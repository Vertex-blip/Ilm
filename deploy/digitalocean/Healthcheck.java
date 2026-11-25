import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;

/** Container liveness only; database and authenticated-flow checks are separate release gates. */
public final class Healthcheck {
    public static void main(String[] args) throws Exception {
        HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(2)).build();
        HttpRequest request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:8080/api/health"))
                .timeout(Duration.ofSeconds(4)).GET().build();
        if (client.send(request, HttpResponse.BodyHandlers.discarding()).statusCode() != 200) {
            System.exit(1);
        }
    }
}
