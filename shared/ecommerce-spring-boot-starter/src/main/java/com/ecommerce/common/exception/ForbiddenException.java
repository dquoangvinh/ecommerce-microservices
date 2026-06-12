package com.ecommerce.common.exception;

import org.springframework.http.HttpStatus;

public class ForbiddenException extends BusinessException {

    public ForbiddenException(String message) {
        super(message, "FORBIDDEN", HttpStatus.FORBIDDEN);
    }

    public ForbiddenException() {
        super("Access denied", "FORBIDDEN", HttpStatus.FORBIDDEN);
    }

}
