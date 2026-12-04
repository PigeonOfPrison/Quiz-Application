package com.Dolkara.analytics_service;

import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;

@Tag("integration") // needs live infra (Postgres, Consul, Kafka...); see README "Tests"
@SpringBootTest
class AnalyticsServiceApplicationTests {

	@Test
	void contextLoads() {
	}

}
