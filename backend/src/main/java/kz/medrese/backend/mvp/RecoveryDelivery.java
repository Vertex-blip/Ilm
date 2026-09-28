package kz.medrese.backend.mvp;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Base64;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

interface RecoveryDelivery {
    boolean emailAvailable();
    boolean smsAvailable();
    void sendEmail(String address, String token);
    void startSms(String phone);
    boolean checkSms(String phone, String code);
}

@Component
class ExternalRecoveryDelivery implements RecoveryDelivery {
    private final String resendKey;
    private final String emailFrom;
    private final String baseUrl;
    private final String twilioAccount;
    private final String twilioSecret;
    private final String twilioService;
    private final ObjectMapper json;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();

    ExternalRecoveryDelivery(@Value("${recovery.email.resend-key:}") String resendKey,
                             @Value("${recovery.email.from:}") String emailFrom,
                             @Value("${recovery.base-url:https://ilm-medrese.vercel.app}") String baseUrl,
                             @Value("${recovery.sms.twilio-account:}") String twilioAccount,
                             @Value("${recovery.sms.twilio-secret:}") String twilioSecret,
                             @Value("${recovery.sms.twilio-service:}") String twilioService,
                             ObjectMapper json) {
        this.resendKey = resendKey;
        this.emailFrom = emailFrom;
        this.baseUrl = baseUrl.replaceAll("/+$", "");
        this.twilioAccount = twilioAccount;
        this.twilioSecret = twilioSecret;
        this.twilioService = twilioService;
        this.json = json;
    }

    public boolean emailAvailable() {
        return !resendKey.isBlank() && !emailFrom.isBlank() && baseUrl.startsWith("https://");
    }

    public boolean smsAvailable() {
        return !twilioAccount.isBlank() && !twilioSecret.isBlank()
                && twilioService.matches("VA[0-9a-fA-F]{32}");
    }

    public void sendEmail(String address, String token) {
        if (!emailAvailable()) throw unavailable();
        String link = baseUrl + "/#reset=" + token;
        try {
            String body = json.writeValueAsString(Map.of(
                    "from", emailFrom,
                    "to", new String[]{address},
                    "subject", "ILM: Құпия сөзді қалпына келтіру",
                    "text", "ILM құпия сөзін қалпына келтіру үшін сілтемені ашыңыз (15 минут ішінде): "
                            + link + "\nЕгер сіз сұрамаған болсаңыз, бұл хатты елемеңіз."));
            HttpRequest request = HttpRequest.newBuilder(URI.create("https://api.resend.com/emails"))
                    .timeout(Duration.ofSeconds(10))
                    .header("Authorization", "Bearer " + resendKey)
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(body)).build();
            if (http.send(request, HttpResponse.BodyHandlers.discarding()).statusCode() / 100 != 2) throw unavailable();
        } catch (Exception ex) {
            if (ex instanceof InterruptedException) Thread.currentThread().interrupt();
            throw unavailable();
        }
    }

    public void startSms(String phone) {
        if (!smsAvailable()) throw unavailable();
        JsonNode result = twilio("/Verifications", "To=" + encode(phone) + "&Channel=sms");
        if (!"pending".equals(result.path("status").asText())) throw unavailable();
    }

    public boolean checkSms(String phone, String code) {
        if (!smsAvailable()) throw unavailable();
        try {
            JsonNode result = twilio("/VerificationCheck", "To=" + encode(phone) + "&Code=" + encode(code));
            return "approved".equals(result.path("status").asText());
        } catch (RecoveryProviderRejected ex) {
            return false;
        }
    }

    private JsonNode twilio(String path, String body) {
        String basic = Base64.getEncoder().encodeToString(
                (twilioAccount + ":" + twilioSecret).getBytes(StandardCharsets.UTF_8));
        try {
            HttpRequest request = HttpRequest.newBuilder(
                    URI.create("https://verify.twilio.com/v2/Services/" + twilioService + path))
                    .timeout(Duration.ofSeconds(10))
                    .header("Authorization", "Basic " + basic)
                    .header("Content-Type", "application/x-www-form-urlencoded")
                    .POST(HttpRequest.BodyPublishers.ofString(body)).build();
            HttpResponse<String> response = http.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() == 404 || response.statusCode() == 400) throw new RecoveryProviderRejected();
            if (response.statusCode() / 100 != 2) throw unavailable();
            return json.readTree(response.body());
        } catch (RecoveryProviderRejected ex) {
            throw ex;
        } catch (Exception ex) {
            if (ex instanceof InterruptedException) Thread.currentThread().interrupt();
            throw unavailable();
        }
    }

    private static String encode(String value) { return URLEncoder.encode(value, StandardCharsets.UTF_8); }
    private static ApiFailure unavailable() {
        return new ApiFailure(HttpStatus.SERVICE_UNAVAILABLE, "Recovery service is temporarily unavailable", "RECOVERY_UNAVAILABLE");
    }
    private static class RecoveryProviderRejected extends RuntimeException { }
}
