package com.email.writer.app;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.http.HttpHeaders;
import org.springframework.stereotype.Service;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.util.retry.Retry;
import reactor.core.publisher.Mono;
import java.time.Duration;


import java.util.Map;

@Service
public class EmailGeneratorService {

    private final WebClient webClient;
    @Value("${gemini.api.url}")
    private String geminiApiUrl;

    @Value("${gemini.api.key}")
    private String geminiApiKey;

    public EmailGeneratorService(WebClient.Builder webClientBuilder) {
        this.webClient = webClientBuilder.build();
    }

    public String generateEmailReply(EmailRequest emailRequest) {
        //build the prompt
        String prompt = buildPrompt(emailRequest);
        //craft a request
        Map<String,Object> requestBody= Map.of(
                "contents",new Object[]{
                Map.of("parts", new Object[]{
                        Map.of("text", prompt)
                })
        });
        //do request and get response
        String response = webClient.post()
                .uri(geminiApiUrl + "?key=" + geminiApiKey)
                .header(HttpHeaders.CONTENT_TYPE, "application/json")
                .bodyValue(requestBody)
                .retrieve()
                .onStatus(status -> status.value() == 429,
                        clientResponse -> Mono.error(new RuntimeException("RATE_LIMIT"))
                )
                .bodyToMono(String.class)
                .retryWhen(
                        Retry.backoff(3, Duration.ofSeconds(2))
                                .filter(ex -> ex.getMessage().equals("RATE_LIMIT"))
                )
                .block();


        // Extract response and return response::
        return extractResponseContent(response);
    }

    private String extractResponseContent(String response) {
        try {
           ObjectMapper objectMapper= new ObjectMapper();
           JsonNode rootNode= objectMapper.readTree(response);
           return rootNode.path("candidates").get(0)
                   .path("content")
                   .path("parts")
                   .get(0)
                   .get("text")
                   .asText();
        } catch (Exception e){
            return "Error processing request"+e.getMessage();
        }
    }

    private String buildPrompt(EmailRequest emailRequest) {
        StringBuilder prompt = new StringBuilder();
        prompt.append("Generate a email reply for the following given email content . Please dont generate the subject line. ");
      if(emailRequest.getTone()!=null&& ! emailRequest.getTone().isEmpty()){
          prompt.append("Use a ").append(emailRequest.getTone()).append("tone. ");
      }
      prompt.append("/n Original Email").append(emailRequest.getEmailContent());
      return prompt.toString();
    }
}
