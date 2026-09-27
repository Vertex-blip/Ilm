package kz.medrese.backend.mvp;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

@Component
public class GroqAiProvider implements AiProvider {
    private static final Logger log = LoggerFactory.getLogger(GroqAiProvider.class);

    private final RestClient client;
    private final ObjectMapper json;
    private final String apiKey;
    private final String model;

    GroqAiProvider(ObjectMapper json,
                   @Value("${ilm.ai.groq.api-key:}") String apiKey,
                   @Value("${ilm.ai.groq.base-url:https://api.groq.com/openai/v1}") String baseUrl,
                   @Value("${ilm.ai.groq.model:openai/gpt-oss-120b}") String model,
                   @Value("${ilm.ai.groq.timeout-seconds:30}") int timeoutSeconds) {
        this.json = json;
        this.apiKey = apiKey != null ? apiKey.trim() : "";
        this.model = model != null && !model.isBlank() ? model.trim() : "openai/gpt-oss-120b";
        var factory = new JdkClientHttpRequestFactory();
        factory.setReadTimeout(Duration.ofSeconds(Math.max(1, timeoutSeconds)));
        this.client = RestClient.builder().baseUrl(baseUrl).requestFactory(factory).build();
        log.info("Groq AI Provider initialized: model={}, configured={}", this.model, !this.apiKey.isBlank());
    }

    @Override
    public boolean isConfigured() {
        return !apiKey.isBlank();
    }

    @Override
    public Map<String, Object> complete(List<Map<String, Object>> messages,
                                        List<Map<String, Object>> tools) {
        if (apiKey.isBlank()) {
            throw new ApiFailure(HttpStatus.SERVICE_UNAVAILABLE, "ILM AI is not configured. GROQ_API_KEY is missing.", "AI_CONFIGURATION_ERROR");
        }
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("model", model);
        body.put("messages", messages);
        if (tools != null && !tools.isEmpty()) {
            body.put("tools", tools);
            body.put("tool_choice", "auto");
            body.put("parallel_tool_calls", false);
        }
        body.put("temperature", 0.1);
        try {
            JsonNode response = client.post().uri("/chat/completions")
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + apiKey)
                    .contentType(MediaType.APPLICATION_JSON).body(body).retrieve().body(JsonNode.class);
            JsonNode message = response == null ? null : response.path("choices").path(0).path("message");
            if (message == null || message.isMissingNode()) {
                throw new ApiFailure(HttpStatus.BAD_GATEWAY, "Invalid AI provider response", "AI_INVALID_RESPONSE");
            }
            @SuppressWarnings("unchecked")
            Map<String, Object> mapped = json.convertValue(message, Map.class);
            return mapped;
        } catch (ApiFailure af) {
            throw af;
        } catch (RestClientResponseException ex) {
            int statusCode = ex.getStatusCode().value();
            String responseBody = ex.getResponseBodyAsString();
            if (statusCode == 401 || statusCode == 403) {
                log.error("Groq authorization failed with HTTP {}: {}", statusCode, safeErrorSummary(responseBody));
                throw new ApiFailure(HttpStatus.BAD_GATEWAY, "ILM AI credentials or provider permissions need attention", "AI_AUTHENTICATION_ERROR");
            } else if (statusCode == 429) {
                log.warn("Groq rate limit reached: {}", safeErrorSummary(responseBody));
                throw new ApiFailure(HttpStatus.TOO_MANY_REQUESTS, "ILM AI rate limit reached. Please try again shortly.", "AI_RATE_LIMITED");
            } else if (statusCode == 400) {
                log.error("Groq rejected the request with HTTP 400: {}", safeErrorSummary(responseBody));
                throw new ApiFailure(HttpStatus.BAD_GATEWAY, "ILM AI request was rejected by the provider", "AI_INVALID_REQUEST");
            } else if (statusCode == 404) {
                log.error("Groq model/request error for model '{}': {}", model, safeErrorSummary(responseBody));
                throw new ApiFailure(HttpStatus.BAD_GATEWAY, "ILM AI model configuration needs attention", "AI_CONFIGURATION_ERROR");
            } else if (statusCode >= 500) {
                log.warn("Groq provider returned HTTP {}: {}", statusCode, safeErrorSummary(responseBody));
                HttpStatus mapped = statusCode == 503 ? HttpStatus.SERVICE_UNAVAILABLE
                        : statusCode == 504 ? HttpStatus.GATEWAY_TIMEOUT : HttpStatus.BAD_GATEWAY;
                String code = statusCode == 503 ? "AI_PROVIDER_UNAVAILABLE" : "AI_PROVIDER_ERROR";
                throw new ApiFailure(mapped, "ILM AI provider is temporarily unavailable", code);
            } else {
                log.warn("Groq provider returned HTTP {}: {}", statusCode, safeErrorSummary(responseBody));
                throw new ApiFailure(HttpStatus.BAD_GATEWAY, "ILM AI provider error", "AI_PROVIDER_ERROR");
            }
        } catch (ResourceAccessException ex) {
            boolean timeout = hasTimeout(ex);
            log.warn("Groq request {}: {}", timeout ? "timed out" : "could not connect",
                    ex.getMostSpecificCause() == null ? "network error" : ex.getMostSpecificCause().getClass().getSimpleName());
            if (timeout) throw new ApiFailure(HttpStatus.GATEWAY_TIMEOUT, "ILM AI request timed out", "AI_TIMEOUT");
            throw new ApiFailure(HttpStatus.SERVICE_UNAVAILABLE, "ILM AI provider could not be reached", "AI_PROVIDER_UNAVAILABLE");
        } catch (Exception ex) {
            log.error("Unexpected Groq integration error: {}", ex.getClass().getSimpleName());
            throw new ApiFailure(HttpStatus.SERVICE_UNAVAILABLE, "ILM AI provider is temporarily unavailable", "AI_PROVIDER_UNAVAILABLE");
        }
    }

    @Override
    public String model() {
        return model;
    }

    private String safeErrorSummary(String responseBody) {
        if (responseBody == null || responseBody.isBlank()) return "empty response";
        try {
            JsonNode root = json.readTree(responseBody);
            JsonNode err = root.path("error").path("message");
            if (!err.isMissingNode() && !err.asText().isBlank()) {
                String msg = err.asText();
                return msg.length() > 200 ? msg.substring(0, 200) + "..." : msg;
            }
        } catch (Exception ignored) {
        }
        return responseBody.length() > 200 ? responseBody.substring(0, 200) + "..." : responseBody;
    }

    private static boolean hasTimeout(Throwable error) {
        for (Throwable current = error; current != null; current = current.getCause()) {
            if (current instanceof java.net.SocketTimeoutException
                    || current instanceof java.net.http.HttpTimeoutException
                    || current instanceof java.io.InterruptedIOException) return true;
        }
        return false;
    }
}
