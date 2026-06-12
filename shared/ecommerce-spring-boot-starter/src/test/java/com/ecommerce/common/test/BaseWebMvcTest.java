package com.ecommerce.common.test;

import tools.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

/**
 * Base class for Web MVC tests (controller tests).
 * Provides MockMvc and ObjectMapper for testing REST endpoints.
 *
 * <p>Usage:
 * <pre>
 * @WebMvcTest(MyController.class)
 * class MyControllerTest extends BaseWebMvcTest {
 *
 *     @MockBean
 *     private MyService myService;
 *
 *     @Test
 *     void shouldReturnOk() throws Exception {
 *         mockMvc.perform(get("/api/v1/resource"))
 *                .andExpect(status().isOk());
 *     }
 * }
 * </pre>
 */
@AutoConfigureMockMvc
@ActiveProfiles("test")
public abstract class BaseWebMvcTest {

    @Autowired
    protected MockMvc mockMvc;

    @Autowired
    protected ObjectMapper objectMapper;

    /**
     * Converts an object to JSON string.
     *
     * @param obj the object to convert
     * @return JSON string representation
     */
    protected String toJson(Object obj) {
        try {
            return objectMapper.writeValueAsString(obj);
        } catch (Exception e) {
            throw new RuntimeException("Failed to convert object to JSON", e);
        }
    }

    /**
     * Converts JSON string to an object.
     *
     * @param json  the JSON string
     * @param clazz the target class
     * @param <T>   the type of the target class
     * @return the deserialized object
     */
    protected <T> T fromJson(String json, Class<T> clazz) {
        try {
            return objectMapper.readValue(json, clazz);
        } catch (Exception e) {
            throw new RuntimeException("Failed to convert JSON to object", e);
        }
    }
}
