package com.ecommerce.common.exception;

import org.springframework.http.HttpStatus;

import java.util.Map;

public class ValidationException extends BusinessException {

    public ValidationException(String message) {
        super(message, "VALIDATION_ERROR", HttpStatus.BAD_REQUEST);
    }

    public ValidationException(String message, Map<String, String> fieldErrors) {
        super(message, "VALIDATION_ERROR", HttpStatus.BAD_REQUEST, fieldErrors);
    }

}
