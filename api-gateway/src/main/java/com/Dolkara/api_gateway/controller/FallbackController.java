package com.Dolkara.api_gateway.controller;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import reactor.core.publisher.Mono;

import java.util.Map;

/**
 * Target of the CircuitBreaker default filter (fallbackUri=forward:/fallback).
 * Without this, an open circuit surfaced as a 404; the frontend treats 503 as
 * "service is warming up, retry shortly".
 */
@RestController
public class FallbackController {

    @RequestMapping("/fallback")
    public Mono<ResponseEntity<Map<String, String>>> fallback() {
        return Mono.just(ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                .body(Map.of("message", "Service temporarily unavailable, please retry shortly")));
    }
}
