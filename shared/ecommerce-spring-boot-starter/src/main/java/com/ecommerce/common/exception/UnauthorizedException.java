package com.ecommerce.common.exception;

import org.springframework.http.HttpStatus;

public class UnauthorizedException extends BusinessException {

    public UnauthorizedException(String message) {
        super(message, "UNAUTHORIZED", HttpStatus.UNAUTHORIZED);
    }

    public UnauthorizedException() {
        super("Unauthorized access", "UNAUTHORIZED", HttpStatus.UNAUTHORIZED);
    }

}
