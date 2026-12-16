package com.carbontrack.entity;

public enum AuthProvider {
    LOCAL,
    GOOGLE,
    /** Throwaway account from "Try the demo": no password, no email, deleted after a day. */
    DEMO
}
