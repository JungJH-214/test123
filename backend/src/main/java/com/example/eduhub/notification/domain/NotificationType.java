package com.example.eduhub.notification.domain;

import com.example.eduhub.enrollment.event.ConfirmReason;

/** 알림 종류 (FR-09). */
public enum NotificationType {
  ENROLLMENT_CONFIRMED,
  WAITING_PROMOTED;

  public static NotificationType from(ConfirmReason reason) {
    switch (reason) {
      case APPLIED:
        return ENROLLMENT_CONFIRMED;
      case PROMOTED:
        return WAITING_PROMOTED;
      default:
        throw new IllegalArgumentException("알 수 없는 확정 이유: " + reason);
    }
  }
}
