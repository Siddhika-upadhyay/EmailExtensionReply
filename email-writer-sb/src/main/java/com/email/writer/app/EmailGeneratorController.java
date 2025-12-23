package com.email.writer.app;

import lombok.AllArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@AllArgsConstructor
@RequestMapping("/api/email")
@CrossOrigin(origins ="*")
public class EmailGeneratorController {
    private final EmailGeneratorService emailGeneratorService;
    @PostMapping("/generate")
    public ResponseEntity<?> generateEmail(@RequestBody EmailRequest request) {
        try {
            return ResponseEntity.ok(emailGeneratorService.generateEmailReply(request));
        } catch (Exception e) {
            if (e.getMessage().equals("RATE_LIMIT")) {
                return ResponseEntity.status(429).body("Gemini API rate limit reached. Try again in a few seconds.");
            }
            return ResponseEntity.status(500).body("Server error: " + e.getMessage());
        }
    }
}
